import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * features/feature-09 FR-014 (BP-COMMS-READ-ACK-AC-001, BP-COMMS-PROVIDER-ACCEPT-001).
 *
 * recordProviderAcceptance is the only writer of communication_provider_acceptances.
 * The SMS sender calls it only on a provider response that accepted the message.
 * Returns false when the evidence could not be committed, so a caller never reports
 * delivery it cannot prove.
 */
export async function recordProviderAcceptance(
  prisma: Pick<PrismaService, 'communication_provider_acceptances'>,
  args: {
    tenantId: string;
    provider: string;
    providerReference: string;
    segments: number;
  },
): Promise<boolean> {
  try {
    await prisma.communication_provider_acceptances.create({
      data: {
        tenant_id: args.tenantId,
        channel: 'sms',
        provider: args.provider,
        provider_reference: args.providerReference,
        segments: args.segments,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Logs one SMS dispatch to broadcast_logs. `delivered_count` is set only from a
 * committed provider-acceptance record; a sent status without one is recorded as
 * sent, never as delivered.
 */
export async function logSmsBroadcast(
  prisma: Pick<PrismaService, 'broadcast_logs'>,
  logger: Logger,
  args: {
    tenantId: string;
    message: string;
    status: 'sent' | 'failed';
    providerAccepted: boolean;
  },
): Promise<void> {
  try {
    await prisma.broadcast_logs.create({
      data: {
        tenant_id: args.tenantId,
        broadcast_type: 'sms',
        subject: 'SMS Notification',
        content: args.message,
        recipient_count: 1,
        sent_count: args.status === 'sent' ? 1 : 0,
        delivered_count:
          args.status === 'sent' && args.providerAccepted ? 1 : 0,
        channels: ['sms'],
        initiated_by: null,
        sent_at: new Date(),
      },
    });
  } catch {
    logger.warn(`Failed to log SMS to broadcast_logs: ${'unknown error'}`);
  }
}
