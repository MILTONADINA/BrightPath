import { HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canTransition,
  decideRetrieval,
  IRREVERSIBILITY_NOTICE_KEY,
  revokeFutureAccess,
  type ExportPurpose,
  type ExportState,
} from './graph-api-cohort-export-policy-helper';
import {
  exportOrganizationWhere,
  exportRequestScope,
} from './export-lifecycle-common.helper';
import { retrievalDeniedError } from './export-retrieval-denial.helper';
import {
  buildDeliveryNotice,
  DIRECT_CAPABILITY_MAX_TTL_SECONDS,
  MINIMUM_NOTICE_TEXT,
  type DeliveryNotice,
} from './export-delivery-notice.helper';

/**
 * Provisional accepted expiry of a direct capability (LB-33). It is bounded by
 * the delivery-notice ceiling so no grant can outlive the accepted maximum.
 */
export const EXPORT_RETRIEVAL_TTL_MS = Math.min(
  15 * 60 * 1000,
  DIRECT_CAPABILITY_MAX_TTL_SECONDS * 1000,
);

export interface RetrievalGrantView {
  export_id: string;
  retrieval_id: string;
  grant_kind: 'CAPABILITY';
  expires_at: string;
  notice: typeof IRREVERSIBILITY_NOTICE_KEY;
  /** FR-016: minimum notice plus the exact purpose-bound capability. */
  delivery_notice: DeliveryNotice;
}

/**
 * FR-011 / FR-014 / US-52.3: re-authorize the requester, purpose, recipient and
 * artifact, then write the grant row and its disclosure receipt in ONE
 * SERIALIZABLE transaction. The grant is returned only after that commit, so a
 * failed receipt write releases no grant and no bytes (SC-004).
 */
@Injectable()
export class ExportRetrievalService {
  constructor(private readonly prisma: PrismaService) {}

  async requestRetrieval(
    userId: string,
    tenantId: string,
    exportId: string,
    recipientId: string,
    now: Date = new Date(),
  ): Promise<RetrievalGrantView> {
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const expiresAt = new Date(now.getTime() + EXPORT_RETRIEVAL_TTL_MS);
    const granted = await this.prisma
      .$transaction(
        async (tx) => {
          const job = await tx.export_jobs.findFirst({
            where: {
              id: exportId,
              tenant_id: tenantId,
              ...exportOrganizationWhere(scope),
            },
          });
          if (!job) throw new NotFoundException();
          const recipients = await tx.export_recipients.findMany({
            where: { tenant_id: tenantId, export_id: exportId },
            select: {
              recipient_id: true,
              confirmed_at: true,
              revoked_at: true,
            },
          });
          const artifactDigest = job.artifact_digest ?? '';
          const decision = decideRetrieval(
            {
              state: job.state as ExportState,
              requesterId: job.requester_id,
              purpose: job.purpose as ExportPurpose,
              recipients: recipients.map((r) => ({
                id: r.recipient_id,
                confirmedAt: r.confirmed_at,
                revokedAt: r.revoked_at,
              })),
              expiresAt: job.expires_at ?? new Date(0),
              artifactDigest,
            },
            {
              requesterId: userId,
              purpose: job.purpose as ExportPurpose,
              recipientId,
              artifactDigest,
              now,
            },
          );
          if (!decision.allowed) throw retrievalDeniedError(decision.reason);

          const row = await tx.export_retrievals.create({
            data: {
              tenant_id: tenantId,
              organization_id: job.organization_id,
              export_id: exportId,
              requester_id: userId,
              purpose: job.purpose,
              grant_kind: 'CAPABILITY',
              expires_at: expiresAt,
            },
          });
          const recipient = recipients.find(
            (r) => r.recipient_id === recipientId,
          );
          await tx.export_disclosure_receipts.create({
            data: {
              tenant_id: tenantId,
              organization_id: job.organization_id,
              export_id: exportId,
              retrieval_id: row.id,
              requester_id: userId,
              purpose: job.purpose,
              artifact_digest: artifactDigest,
            },
          });
          return {
            retrievalId: row.id,
            purpose: job.purpose,
            recipientConfirmed: Boolean(
              recipient?.confirmed_at && !recipient.revoked_at,
            ),
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      )
      .catch((error: unknown) => {
        if (error instanceof HttpException) throw error;
        // Any other failure, including a lost receipt write, fails closed.
        throw new DomainException(
          ErrorCode.EXPORT_DISCLOSURE_RECEIPT_UNAVAILABLE,
          'The disclosure receipt could not be retained; no bytes were released.',
        );
      });
    return {
      export_id: exportId,
      retrieval_id: granted.retrievalId,
      grant_kind: 'CAPABILITY',
      expires_at: expiresAt.toISOString(),
      notice: IRREVERSIBILITY_NOTICE_KEY,
      delivery_notice: buildDeliveryNotice({
        purpose: granted.purpose,
        recipientId,
        recipientConfirmed: granted.recipientConfirmed,
        capabilityId: granted.retrievalId,
        issuedAt: now,
        expiresAt,
        minimumNotice: MINIMUM_NOTICE_TEXT,
      }),
    };
  }

  /** FR-013: stops future retrieval; the response never claims recall. */
  async revokeExport(userId: string, tenantId: string, exportId: string) {
    const scope = await exportRequestScope(this.prisma, tenantId, userId);
    const job = await this.prisma.export_jobs.findFirst({
      where: {
        id: exportId,
        tenant_id: tenantId,
        ...exportOrganizationWhere(scope),
      },
    });
    if (!job) throw new NotFoundException();
    const target = revokeFutureAccess();
    if (job.state === target.state) {
      return revokeView(exportId, target.state);
    }
    if (!canTransition(job.state as ExportState, target.state)) {
      throw new DomainException(
        ErrorCode.EXPORT_STATE_CONFLICT,
        'This export cannot be revoked in its current state.',
      );
    }
    await this.prisma.export_jobs.updateMany({
      where: {
        id: exportId,
        tenant_id: tenantId,
        organization_id: job.organization_id,
        state: job.state,
      },
      data: { state: target.state, state_changed_at: new Date() },
    });
    return revokeView(exportId, target.state);
  }
}

function revokeView(exportId: string, state: 'REVOKED_FOR_FUTURE_ACCESS') {
  return {
    export_id: exportId,
    state,
    recall_claimed: false as const,
    notice: IRREVERSIBILITY_NOTICE_KEY,
  };
}
