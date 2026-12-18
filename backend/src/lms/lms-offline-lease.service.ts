import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  renewedLeaseExpiry,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import {
  deniedAudit,
  intentReused,
  leaseNotFound,
  leaseStateOf,
  leaseUnusable,
  preloadRefused,
  requestDigest,
  toLease,
} from './lms-offline-experience.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';
import type {
  LmsOfflineLeaseDto,
  LmsOfflineLeaseRenewDto,
  LmsOfflineLeaseRevokeDto,
} from './dto/lms-offline-experience.dto';

const RENEW = 'lms.offline.lease.renew';
const REVOKE = 'lms.offline.lease.revoke';

/**
 * Lease renewal and revocation (FR-001, FR-011 AC-004, FR-012). Server
 * instants decide every state; a device clock never extends a lease. Renewal
 * re-checks the current grant and is denied after revocation or expiry;
 * revocation locks the partition at the device's next contact and revoked
 * rows are immutable (database trigger). One intent_id per lease.
 */
@Injectable()
export class LmsOfflineLeaseService {
  private readonly logger = new Logger(LmsOfflineLeaseService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  renew(
    actor: LmsOfflineActor,
    leaseId: string,
    dto: LmsOfflineLeaseRenewDto,
  ): Promise<LmsOfflineLeaseDto> {
    const digest = requestDigest(RENEW, actor, { lease_id: leaseId, ...dto });
    return this.prisma.$transaction(async (tx) => {
      const prior = await tx.lms_offline_leases.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentReused();
        return toLease(prior, leaseStateOf(prior, new Date()));
      }
      // Only the lease's own principal on its own device can renew it.
      const lease = await tx.lms_offline_leases.findFirst({
        where: {
          tenant_id: actor.tenantId,
          id: leaseId,
          principal_id: actor.actorId,
          device_id: dto.device_id,
        },
      });
      const granted = lease
        ? await this.capability.has(
            actor.tenantId,
            lease.organization_id,
            actor.actorId,
            RENEW,
          )
        : false;
      if (!lease || !granted) {
        this.audit.log(deniedAudit(actor, RENEW));
        throw leaseNotFound();
      }
      const now = new Date();
      const state = leaseStateOf(lease, now);
      if (state !== 'active') {
        if (state === 'expired') {
          this.logger.warn(`signal=local_lease_expired lease=${lease.id}`);
        }
        throw leaseUnusable(state);
      }
      const expiresAt = renewedLeaseExpiry(now, this.profile);
      if (!expiresAt) throw preloadRefused('expiry_out_of_policy');
      await tx.lms_offline_leases.update({
        where: { id: lease.id, tenant_id: actor.tenantId },
        data: { superseded_at: now },
      });
      const next = await tx.lms_offline_leases.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: lease.organization_id,
          authorization_id: lease.authorization_id,
          principal_id: lease.principal_id,
          device_id: lease.device_id,
          byte_bound: lease.byte_bound,
          issued_at: now,
          expires_at: expiresAt,
          renewed_from_lease_id: lease.id,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: 'LmsOfflineLease',
          resourceId: next.id,
          schoolId: lease.organization_id,
          changes: { scope: 'lease.renewed', renewed_from: lease.id },
        },
        { tx },
      );
      return toLease(next, 'active');
    });
  }

  revoke(
    actor: LmsOfflineActor,
    leaseId: string,
    dto: LmsOfflineLeaseRevokeDto,
  ): Promise<LmsOfflineLeaseDto> {
    const digest = requestDigest(REVOKE, actor, { lease_id: leaseId, ...dto });
    return this.prisma.$transaction(async (tx) => {
      const lease = await tx.lms_offline_leases.findFirst({
        where: { tenant_id: actor.tenantId, id: leaseId },
      });
      const granted = lease
        ? await this.capability.has(
            actor.tenantId,
            lease.organization_id,
            actor.actorId,
            REVOKE,
          )
        : false;
      if (!lease || !granted) {
        this.audit.log(deniedAudit(actor, REVOKE));
        throw leaseNotFound();
      }
      if (lease.revoked_at) {
        if (lease.revoke_intent_id !== dto.intent_id)
          throw leaseUnusable('revoked');
        if (lease.revoke_digest !== digest) throw intentReused();
        return toLease(lease, 'revoked');
      }
      const now = new Date();
      // Lock the whole partition of this authorization on this device.
      await tx.lms_offline_leases.updateMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: lease.organization_id,
          authorization_id: lease.authorization_id,
          device_id: lease.device_id,
          revoked_at: null,
        },
        data: {
          revoked_at: now,
          revoke_reason: dto.reason,
          revoked_by: actor.actorId,
          revoke_intent_id: dto.intent_id,
          revoke_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'UPDATE',
          resourceType: 'LmsOfflineLease',
          resourceId: lease.id,
          schoolId: lease.organization_id,
          changes: { scope: 'lease.revoked', reason: dto.reason },
        },
        { tx },
      );
      return toLease({ ...lease, revoked_at: now }, 'revoked');
    });
  }
}
