import type { PrismaService } from '../../prisma/prisma.service';
import { recordProviderAcceptance } from './sms-sender-records.helper';
import { measureSmsSegments } from './sms-segmentation.helper';

/**
 * features/feature-09 FR-014 (BP-COMMS-READ-ACK-AC-001, BP-COMMS-PROVIDER-ACCEPT-001).
 *
 * The SMS provider boundary. A provider implements SmsProviderAdapter and returns
 * only what it reported. dispatchThroughAdapter is the single path that turns an
 * accepted provider response into a communication_provider_acceptances row, so
 * 'delivered' is only ever derived from committed acceptance evidence.
 */

export interface SmsProviderSendRequest {
  phone: string;
  message: string;
  from?: string;
}

export interface SmsProviderOutcome {
  accepted: boolean;
  providerReference: string;
  cost?: string;
  statusText?: string;
}

export interface SmsProviderAdapter {
  readonly provider: string;
  send(request: SmsProviderSendRequest): Promise<SmsProviderOutcome>;
}

export interface AfricasTalkingRecipient {
  number?: string;
  status?: string;
  messageId?: string;
  cost?: string;
}

export interface AfricasTalkingClient {
  SMS: {
    send: (options: {
      to: string[];
      message: string;
      from?: string;
    }) => Promise<{
      SMSMessageData: {
        Message: string;
        Recipients?: AfricasTalkingRecipient[];
      };
    }>;
  };
}

/** Africa's Talking behind the adapter interface. Sandbox only in tests; no live keys. */
export class AfricasTalkingSmsAdapter implements SmsProviderAdapter {
  readonly provider = 'africastalking';

  constructor(private readonly client: AfricasTalkingClient) {}

  async send(request: SmsProviderSendRequest): Promise<SmsProviderOutcome> {
    const result = await this.client.SMS.send({
      to: [request.phone],
      message: request.message,
      from: request.from,
    });
    const recipient = result.SMSMessageData.Recipients?.find(
      (r) => r.number === request.phone,
    );
    return {
      accepted: recipient?.status === 'Success',
      providerReference: recipient?.messageId ?? result.SMSMessageData.Message,
      cost: recipient?.cost,
      statusText: recipient?.status,
    };
  }
}

/**
 * Sends one message through a provider adapter and, only when the provider accepted
 * it and a tenant is known, commits acceptance evidence. `recorded` is false when
 * no evidence was committed, so a caller never reports proof it does not have.
 */
export async function dispatchThroughAdapter(
  prisma: Pick<PrismaService, 'communication_provider_acceptances'>,
  adapter: SmsProviderAdapter,
  args: { tenantId?: string; phone: string; message: string; from?: string },
): Promise<SmsProviderOutcome & { recorded: boolean }> {
  const outcome = await adapter.send({
    phone: args.phone,
    message: args.message,
    from: args.from,
  });
  const recorded =
    outcome.accepted && args.tenantId
      ? await recordProviderAcceptance(prisma, {
          tenantId: args.tenantId,
          provider: adapter.provider,
          providerReference: outcome.providerReference,
          segments: measureSmsSegments(args.message).segments,
        })
      : false;
  return { ...outcome, recorded };
}

/**
 * The configured Africa's Talking client, or null when the two provider settings are
 * absent (no provider: production sends refuse SMS_NOT_CONFIGURED). Moved here from
 * SmsSenderService's constructor unchanged.
 */
export function createAfricasTalkingClientFromEnv(): AfricasTalkingClient | null {
  if (
    !process.env.AFRICASTALKING_API_KEY ||
    !process.env.AFRICASTALKING_USERNAME
  ) {
    return null;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
  const AfricasTalking = require('africastalking');
  // eslint-disable-next-line @typescript-eslint/no-unsafe-call
  return AfricasTalking({
    apiKey: process.env.AFRICASTALKING_API_KEY,
    username: process.env.AFRICASTALKING_USERNAME,
  }) as AfricasTalkingClient;
}
