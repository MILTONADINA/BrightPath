import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import { CommunicationProviderAdmissionService } from '../communication/communication-provider-admission.service';
import { loadProviderAdmissionFacts } from '../communication/communication-provider-admission.helper';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../communication/outbox/comm-capability-grants';
import type { Notification } from './notification-push.service';

/** Same provider-operation vocabulary and live release-authority rule as SMS. */
export const PUSH_DISPATCH_OPERATION = 'communication.push.dispatch';
export const PUSH_PRODUCT_VERSION = 'fcm-v1';

/**
 * FR-022: compose the existing grant, release/provider and exact school-channel
 * authorities. No credential or new enablement flag is an admission source.
 * Missing producer school scope refuses; arbitrary metadata is never scope.
 */
@Injectable()
export class NotificationPushAdmission {
  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: CommunicationProviderAdmissionService,
    private readonly providers: ProviderDecisionsService,
    @Optional()
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource = new DenyAllCommCapabilityGrants(),
  ) {}

  async admit(
    notification: Notification,
    accountRef: string,
  ): Promise<boolean> {
    const { tenantId, organizationId } = notification;
    try {
      const channel = await this.channels.admit({
        tenantId,
        organizationId,
        actorId: notification.sender?.actorId,
        channel: 'PUSH',
        provider: 'firebase',
        accountRef,
        environment: 'LIVE',
      });
      if (!channel.admitted || !tenantId || !organizationId) return false;
      await requireCommCapability(this.grants, {
        tenantId,
        organizationId,
        actorId: notification.sender?.actorId ?? 'system:notifications',
        capability: 'communication.message.send',
        channel: 'push',
      });
      const facts = await loadProviderAdmissionFacts(
        this.prisma,
        tenantId,
        organizationId,
        'MESSAGING',
        'PUSH',
      );
      if (!facts) return false;
      await this.providers.assertAdmitted(tenantId, {
        catalogue_operation_id: PUSH_DISPATCH_OPERATION,
        provider: 'firebase',
        product_version: PUSH_PRODUCT_VERSION,
        country: facts.country,
        currency: null,
        account_ref: accountRef,
        signing_key_ref: null,
        environment: 'live',
        purpose: notification.sender
          ? 'route.send'
          : 'system_notification.send',
      });
      return true;
    } catch {
      // The caller logs one payload-free denial for every refusal, including
      // an unavailable grant/decision store; nothing reaches token lookup.
      return false;
    }
  }
}
