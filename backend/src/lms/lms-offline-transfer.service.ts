import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { LmsOfflineProfile } from '../common/graph-lms-offline-experience-policy-helper';
import {
  transferVerdict,
  type TransferVerdict,
} from '../common/graph-lms-offline-media-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { resourceNotFound } from './lms-offline-experience.helper';
import { transferRefused } from './lms-offline-media.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';

/**
 * Port onto the object-storage policy (BPB-API-FILE-ISSUANCE owns buckets and
 * reservations). The default reports no policy value, so parity fails and
 * every reservation is refused before any costly transfer.
 */
export interface LmsStoragePolicySource {
  maxBytesFor(category: string): Promise<number | null>;
}

export const LMS_STORAGE_POLICY_SOURCE = Symbol('LMS_STORAGE_POLICY_SOURCE');

export const noStoragePolicySource: LmsStoragePolicySource = {
  maxBytesFor: () => Promise.resolve(null),
};

/**
 * The FR-005 transfer gate called before any costly transfer: today by the
 * pack-download path (OfflineLmsPackGate) and, once feature 54 publishes it,
 * by the reservation route (POST /files/reservations). The limit
 * row is a projection of the signed profile, read with tenant AND school
 * predicates; no row means the category is undeclared and refused.
 */
@Injectable()
export class LmsOfflineTransferService {
  private readonly logger = new Logger(LmsOfflineTransferService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
    @Inject(LMS_STORAGE_POLICY_SOURCE)
    private readonly storagePolicy: LmsStoragePolicySource,
  ) {}

  async evaluate(
    actor: LmsOfflineActor,
    input: {
      organizationId: string;
      category: string;
      sizeBytes: number;
      warningAcknowledged: boolean;
    },
    // The caller's open transaction, so the limit row is read on the same
    // connection as the effect it gates (pack download); defaults to the pool.
    tx?: Prisma.TransactionClient,
  ): Promise<Exclude<TransferVerdict, { status: 'refused' }>> {
    const granted = await this.capability.has(
      actor.tenantId,
      input.organizationId,
      actor.actorId,
      'lms.offline.transfer.reserve',
    );
    if (!granted) throw resourceNotFound();
    const row = await (tx ?? this.prisma).lms_transfer_limits.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: input.organizationId,
        profile_id: this.profile.id,
        category: input.category,
      },
      select: { limit_bytes: true, resumable_approved: true },
    });
    const verdict = transferVerdict({
      sizeBytes: input.sizeBytes,
      limit: row
        ? {
            limitBytes: Number(row.limit_bytes),
            resumableApproved: row.resumable_approved,
          }
        : null,
      storagePolicyBytes: await this.storagePolicy.maxBytesFor(input.category),
      singleRequestEnvelopeBytes: this.profile.singleRequestEnvelopeBytes,
      warningAcknowledged: input.warningAcknowledged,
    });
    if (verdict.status === 'refused') {
      this.logger.warn(`transfer_refused reason=${verdict.reason}`);
      throw transferRefused(verdict.reason);
    }
    return verdict;
  }
}
