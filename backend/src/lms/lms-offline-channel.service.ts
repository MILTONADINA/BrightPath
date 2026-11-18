import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  channelRefusal,
  SMS_ASSIGNMENT_NOTICE_PAYLOAD,
  type SmsAssignmentNoticePayload,
} from '../common/graph-lms-offline-channel-policy-helper';
import type {
  LmsChannel,
  LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';

export interface ChannelScope {
  tenantId: string;
  organizationId: string;
  principalId: string;
}

function channelDenied(reason: string): DomainException {
  return new DomainException(
    ErrorCode.LMS_OFFLINE_CHANNEL_DENIED,
    'This channel is not available.',
    { reason },
  );
}

/**
 * SMS assignment notices and USSD grade access (FR-007). There is no route:
 * a channel route exists only behind a profile that names its provider, and
 * release 1 names none (OWNER-PROVIDER-001). Each channel needs its own grant
 * row (tenant AND school AND principal) and its own provider; an SMS grant
 * never answers a USSD grade request. This service never calls a provider:
 * it returns the minimal payload a sandbox adapter may send.
 */
@Injectable()
export class LmsOfflineChannelService {
  private readonly logger = new Logger(LmsOfflineChannelService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  /** The bare notice that an assignment exists; no title, score or answer. */
  async smsAssignmentNotice(
    scope: ChannelScope,
  ): Promise<SmsAssignmentNoticePayload> {
    await this.requireGrant(scope, 'sms_assignment_notice');
    return SMS_ASSIGNMENT_NOTICE_PAYLOAD;
  }

  /**
   * Admits a USSD grade session only under its separate identity, disclosure
   * and provider grant. Grade content is not produced here (out of scope).
   */
  async admitUssdGradeSession(
    scope: ChannelScope,
  ): Promise<{ admitted: true }> {
    await this.requireGrant(scope, 'ussd_grades');
    return { admitted: true };
  }

  private async requireGrant(
    scope: ChannelScope,
    channel: LmsChannel,
  ): Promise<void> {
    const row = await this.prisma.lms_channel_authorizations.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        principal_id: scope.principalId,
        channel,
      },
    });
    const refusal = channelRefusal(
      channel,
      this.profile,
      row
        ? {
            channel: row.channel as LmsChannel,
            identityBindingRef: row.identity_binding_ref,
            disclosureClass: row.disclosure_class,
            providerRef: row.provider_ref,
            consentRef: row.consent_ref,
            revoked: row.revoked_at !== null,
          }
        : null,
    );
    if (refusal) {
      this.logger.warn(`channel_denied channel=${channel} reason=${refusal}`);
      throw channelDenied(refusal);
    }
  }
}
