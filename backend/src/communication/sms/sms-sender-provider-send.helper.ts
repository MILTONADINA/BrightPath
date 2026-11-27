import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  AfricasTalkingSmsAdapter,
  dispatchThroughAdapter,
} from './sms-provider-adapter';
import type { AfricasTalkingClient } from './sms-provider-adapter';
import { logSmsBroadcast } from './sms-sender-records.helper';
import type { SendSmsResult } from './sms-sender-types.helper';

/**
 * One recipient through the configured provider (extracted from
 * SmsSenderService to keep it under the service line cap). FR-014:
 * 'delivered' is only ever recorded from committed acceptance.
 */
export async function sendSmsThroughProvider(
  prisma: PrismaService,
  logger: Logger,
  client: AfricasTalkingClient,
  send: { tenantId?: string; phone: string; message: string; from?: string },
): Promise<SendSmsResult> {
  const { tenantId, phone, message, from } = send;
  const outcome = await dispatchThroughAdapter(
    prisma,
    new AfricasTalkingSmsAdapter(client),
    { tenantId, phone, message, from },
  );
  if (tenantId) {
    await logSmsBroadcast(prisma, logger, {
      tenantId,
      message,
      status: outcome.accepted ? 'sent' : 'failed',
      providerAccepted: outcome.recorded,
    });
  }
  return {
    success: outcome.accepted,
    messageId: outcome.providerReference,
    cost: outcome.cost,
    error: outcome.accepted
      ? undefined
      : outcome.statusText
        ? `Provider status: ${outcome.statusText}`
        : 'Provider omitted per-recipient delivery status',
  };
}
