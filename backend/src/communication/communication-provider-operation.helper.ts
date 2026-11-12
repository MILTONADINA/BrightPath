import {
  type MessagingChannel,
  type OperationSeparationDecision,
  type ProviderEnvironment,
  type ProviderOperationDecisionFacts,
  MESSAGING_CHANNELS,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';

/**
 * FR-015 / US-75.5 (communication): a messaging channel is admitted through
 * the SAME exact-operation rule as finance. A decision for SMS never admits
 * WhatsApp, email or push for the same provider, and vice versa.
 *
 * This is the admission verdict only. The existing per-channel send
 * permission (comm-send-permission.guard) stays in force; a send
 * needs both. Wiring this verdict into the live send path is migration step 3
 * of the spec's rollout and stays off until a decision exists.
 */
export interface MessagingAdmissionInput {
  tenantId: string;
  organizationId: string;
  channel: MessagingChannel;
  provider: string;
  accountRef: string;
  environment: ProviderEnvironment;
  country: string;
}

export function isMessagingChannel(value: string): value is MessagingChannel {
  return (MESSAGING_CHANNELS as readonly string[]).includes(value);
}

export function admitMessagingChannel(
  input: MessagingAdmissionInput,
  decisions: readonly ProviderOperationDecisionFacts[],
  now: Date,
): OperationSeparationDecision {
  return admitProviderOperation(
    {
      key: { family: 'MESSAGING', operation: input.channel },
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      provider: input.provider,
      accountRef: input.accountRef,
      environment: input.environment,
      country: input.country.toUpperCase(),
      currency: null,
    },
    decisions,
    now,
  );
}
